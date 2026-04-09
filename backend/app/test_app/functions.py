from django.http import HttpResponse, JsonResponse

def test_app_func(data):
    '''this is a test'''
    # print(data['message'])
    message="successful test"
    return HttpResponse(message, status=200)